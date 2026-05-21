package in.ouor.phosom;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan("in.ouor.phosom.config")
public class PhosomServerApplication {

	public static void main(String[] args) {
		SpringApplication.run(PhosomServerApplication.class, args);
	}

}
